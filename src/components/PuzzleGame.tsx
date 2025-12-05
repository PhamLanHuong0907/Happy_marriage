import { useState, useEffect, useRef } from "react";
import { Heart, Clock, Trophy, Users, Play, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import weddingImage from "@/assets/wedding-puzzle.png";

// --- FIREBASE IMPORTS ---
import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, onValue, update } from "firebase/database";

// --- CẤU HÌNH FIREBASE ---
// --- CẤU HÌNH FIREBASE ---
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DB_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// ĐỔI SANG SESSION 04 ĐỂ RESET HOÀN TOÀN DỮ LIỆU CŨ BỊ LỖI
const GAME_SESSION_ID = "wedding_session_07";

const GRID_COLS = 10; 
const GRID_ROWS = 6;
const TOTAL_PIECES = GRID_COLS * GRID_ROWS;
const PIECES_PER_PLAYER = TOTAL_PIECES / 2; // 30 mảnh
const GAME_TIME = 30 * 60;

interface PuzzlePiece {
  id: number;
  correctPosition: number;
  currentPosition: number | null;
  imageX: number;
  imageY: number;
}

export const PuzzleGame = () => {
  const [myRole, setMyRole] = useState<1 | 2 | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const [gameState, setGameState] = useState<"waiting" | "playing" | "submitted" | "success">("waiting");
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(GAME_TIME);
  
  const [player1Pieces, setPlayer1Pieces] = useState<PuzzlePiece[]>([]);
  const [player2Pieces, setPlayer2Pieces] = useState<PuzzlePiece[]>([]);
  
  const [player1Board, setPlayer1Board] = useState<(number | null)[]>(Array(PIECES_PER_PLAYER).fill(null));
  const [player2Board, setPlayer2Board] = useState<(number | null)[]>(Array(PIECES_PER_PLAYER).fill(null));
  
  const [p1Finished, setP1Finished] = useState(false);
  const [p2Finished, setP2Finished] = useState(false);

  const [draggedPiece, setDraggedPiece] = useState<{ piece: PuzzlePiece; player: 1 | 2 } | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  // ... các state cũ ...
const [showSuccessImage, setShowSuccessImage] = useState(false); // State mới để điều khiển ảnh 10s
// --- HIỆU ỨNG 10 GIÂY KHI THẮNG ---
  useEffect(() => {
    if (gameState === "success") {
      setShowSuccessImage(true); // Bật ảnh lên
      const timer = setTimeout(() => {
        setShowSuccessImage(false); // Sau 10s thì tắt ảnh, hiện iframe
      }, 10000); // 10000ms = 10 giây

      return () => clearTimeout(timer); // Dọn dẹp timer nếu user thoát
    }
  }, [gameState]);  
const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageLoaded(true);
      initializeLocalPieces(img);
    };
    img.src = weddingImage;
  }, []);

  // --- LOGIC KẾT NỐI FIREBASE ---
  useEffect(() => {
    const gameRef = ref(db, `games/${GAME_SESSION_ID}`);
    
    const unsubscribe = onValue(gameRef, (snapshot) => {
      setIsConnected(true);
      const data = snapshot.val();

      if (data) {
        if (data.status) setGameState(data.status);
        if (data.startTime) setStartTime(data.startTime);
        
        // --- SỬA LỖI QUAN TRỌNG NHẤT Ở ĐÂY ---
        // Hàm này xử lý cả trường hợp Firebase trả về Mảng (Array) hoặc Đối tượng (Object - khi bị thủng lỗ)
        const sanitizeBoard = (boardData: any) => {
            // Tạo một mảng mới tinh có 30 ô null
            const finalBoard = Array(PIECES_PER_PLAYER).fill(null);
            
            if (!boardData) return finalBoard;

            if (Array.isArray(boardData)) {
                // Trường hợp 1: Là mảng (thường khi thả lần lượt)
                boardData.forEach((val, index) => {
                    if (index < PIECES_PER_PLAYER) finalBoard[index] = val;
                });
            } else if (typeof boardData === 'object') {
                // Trường hợp 2: Là Object (khi thả nhảy cóc, ví dụ thả vào ô 10 trước)
                Object.keys(boardData).forEach((key) => {
                    const index = parseInt(key, 10);
                    if (index >= 0 && index < PIECES_PER_PLAYER) {
                        finalBoard[index] = boardData[key];
                    }
                });
            }
            return finalBoard;
        };

        setPlayer1Board(sanitizeBoard(data.player1Board));
        setPlayer2Board(sanitizeBoard(data.player2Board));
        
        setP1Finished(data.p1Finished || false);
        setP2Finished(data.p2Finished || false);
      } else {
        setGameState("waiting");
        setPlayer1Board(Array(PIECES_PER_PLAYER).fill(null));
        setPlayer2Board(Array(PIECES_PER_PLAYER).fill(null));
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (gameState !== "playing" || !startTime) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - startTime) / 1000);
      const remaining = GAME_TIME - elapsedSeconds;
      if (remaining <= 0) setTimeLeft(0);
      else setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [gameState, startTime]);

  const initializeLocalPieces = (img: HTMLImageElement) => {
    const pieceWidth = img.width / GRID_COLS;
    const pieceHeight = img.height / GRID_ROWS;
    
    const leftPieces: PuzzlePiece[] = [];
    const rightPieces: PuzzlePiece[] = [];

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const isLeft = col < GRID_COLS / 2;
        const relativeCol = isLeft ? col : col - (GRID_COLS / 2);
        const correctPos = row * (GRID_COLS / 2) + relativeCol;

        const piece: PuzzlePiece = {
          id: row * GRID_COLS + col,
          correctPosition: correctPos,
          currentPosition: null,
          imageX: col * pieceWidth,
          imageY: row * pieceHeight,
        };

        if (isLeft) leftPieces.push(piece);
        else rightPieces.push(piece);
      }
    }
    // Trộn ngẫu nhiên
    setPlayer1Pieces(leftPieces.sort(() => Math.random() - 0.5));
    setPlayer2Pieces(rightPieces.sort(() => Math.random() - 0.5));
  };

  const handleStartGame = () => {
    if (!imageRef.current) return;
    initializeLocalPieces(imageRef.current);
    const emptyBoard = Array(PIECES_PER_PLAYER).fill(null);

    set(ref(db, `games/${GAME_SESSION_ID}`), {
      status: "playing",
      startTime: Date.now(),
      player1Board: emptyBoard,
      player2Board: emptyBoard,
      p1Finished: false,
      p2Finished: false
    });
    
    toast("🎮 Game đã bắt đầu trên cả 2 máy!");
  };

  // --- XỬ LÝ KÉO THẢ ---
  const handleDragStart = (piece: PuzzlePiece, player: 1 | 2) => {
    setDraggedPiece({ piece, player });
  };

  const handleDragEnd = () => {
    // Reset nếu thả trượt ra ngoài
    setDraggedPiece(null);
  };

  const handleDrop = (slotIndex: number) => {
    if (!draggedPiece || !myRole || draggedPiece.player !== myRole) {
       setDraggedPiece(null); // Reset nếu sai người
       return;
    }

    const currentBoard = myRole === 1 ? player1Board : player2Board;
    if (!currentBoard) return;

    if (currentBoard[slotIndex] !== null && currentBoard[slotIndex] !== undefined) {
        setDraggedPiece(null); // Reset nếu ô đã có ảnh
        return;
    }

    const boardKey = myRole === 1 ? "player1Board" : "player2Board";
    const newBoard = [...currentBoard];
    newBoard[slotIndex] = draggedPiece.piece.id;

    update(ref(db, `games/${GAME_SESSION_ID}`), {
      [boardKey]: newBoard
    });
    setDraggedPiece(null);
  };

  const handleRemove = (slotIndex: number) => {
    if (!myRole) return;
    const boardKey = myRole === 1 ? "player1Board" : "player2Board";
    const currentBoard = myRole === 1 ? player1Board : player2Board;
    
    const newBoard = [...currentBoard];
    newBoard[slotIndex] = null; 
    
    update(ref(db, `games/${GAME_SESSION_ID}`), {
      [boardKey]: newBoard
    });
  };

  const handleResetGame = () => {
    const emptyBoard = Array(PIECES_PER_PLAYER).fill(null);
    set(ref(db, `games/${GAME_SESSION_ID}`), {
        status: "waiting",
        startTime: null,
        player1Board: emptyBoard,
        player2Board: emptyBoard,
        p1Finished: false,
        p2Finished: false
    });
    toast.success("Đã làm mới dữ liệu!");
  };

  const handleSubmit = () => {
    if (!myRole) return;
    const finishKey = myRole === 1 ? "p1Finished" : "p2Finished";
    update(ref(db, `games/${GAME_SESSION_ID}`), {
      [finishKey]: true,
    });
    toast.success("Đã gửi kết quả! Chờ người ấy nhé...");
  };

  useEffect(() => {
    if (p1Finished && p2Finished && gameState !== "success") {
        const check = (board: (number|null)[], pieces: PuzzlePiece[]) => {
             if (!board) return false;
             for (let i = 0; i < board.length; i++) {
                 if (board[i] === null) return false;
                 const piece = pieces.find(p => p.id === board[i]);
                 if (!piece || piece.correctPosition !== i) return false;
             }
             return true;
        };

        if (check(player1Board, player1Pieces) && check(player2Board, player2Pieces)) {
             update(ref(db, `games/${GAME_SESSION_ID}`), { status: "success" });
             toast.success("Hạnh phúc viên mãn! ❤️");
        } else {
            toast.error("Vẫn chưa khớp hình! Hãy kiểm tra lại.");
            update(ref(db, `games/${GAME_SESSION_ID}`), { p1Finished: false, p2Finished: false });
        }
    }
  }, [p1Finished, p2Finished, player1Board, player2Board]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (!myRole) {
    return (
      <div className="min-h-screen bg-gradient-soft flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl text-center max-w-md w-full animate-fade-in">
           <Heart className="w-16 h-16 text-primary mx-auto mb-4" />
           <h1 className="text-2xl font-serif mb-6">Bạn là ai?</h1>
           <div className="space-y-4">
             <Button className="w-full py-6 text-lg bg-blue-600 hover:bg-blue-700" onClick={() => setMyRole(2)}>🤵 Tôi là Chú Rể (Bên Phải)</Button>
             <Button className="w-full py-6 text-lg bg-pink-500 hover:bg-pink-600" onClick={() => setMyRole(1)}>👰 Tôi là Cô Dâu (Bên Trái)</Button>
           </div>
           {!isConnected && <p className="text-sm text-muted-foreground mt-4"><Loader2 className="inline w-3 h-3 animate-spin"/> Đang kết nối server...</p>}
        </div>
      </div>
    );
  }

  if (gameState === "success") {
    return (
      <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
        {showSuccessImage ? (
          // --- GIAI ĐOẠN 1: HIỆN ẢNH FULL MÀN HÌNH (10s) ---
          <div className="relative w-full h-full flex items-center justify-center p-4 animate-in fade-in duration-1000">
             <img 
               src={weddingImage} 
               alt="Happy Ending" 
               className="max-w-full max-h-full object-contain rounded-lg shadow-2xl drop-shadow-[0_0_25px_rgba(255,105,180,0.8)]"
             />
             <p className="absolute bottom-10 text-white/80 text-sm animate-pulse">
               Đang chuyển sang điều bất ngờ...
             </p>
          </div>
        ) : (
          // --- GIAI ĐOẠN 2: HIỆN IFRAME TRÁI TIM (Sau 10s) ---
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-1000">
            <iframe src="/heart-animation.html" className="w-full h-full border-0 absolute inset-0" />
            <div className="absolute bottom-10 left-0 right-0 z-50 flex flex-col items-center animate-fade-in">
                <div className="bg-white/90 p-6 rounded-2xl shadow-2xl text-center max-w-sm mx-4">
                    <h2 className="text-2xl font-bold text-primary mb-2">Chúc Mừng Hạnh Phúc! 🎉</h2>
                    <Button onClick={handleResetGame} className="btn-romantic w-full mt-4">
                      <RotateCcw className="w-4 h-4 mr-2"/> Chơi lại
                    </Button>
                </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-soft py-4 px-2 md:py-8 md:px-4">
      <div className="text-center mb-6">
         <div className="inline-block bg-white/80 backdrop-blur px-4 py-1 rounded-full text-sm border border-primary/20 mb-2">
            Vai trò: <strong>{myRole === 1 ? "👰 Cô Dâu" : "🤵 Chú Rể"}</strong>
            <button onClick={handleResetGame} className="ml-4 text-xs text-muted-foreground underline hover:text-primary">(Reset)</button>
         </div>
         <h1 className="romantic-title text-2xl md:text-3xl">💕 Ghép Hình Tình Yêu 💕</h1>
      </div>

      {gameState === "waiting" && (
        <div className="max-w-2xl mx-auto text-center player-card">
           <Heart className="w-16 h-16 text-primary mx-auto mb-4 animate-pulse" />
           <h2 className="text-xl mb-4">Sẵn sàng chưa?</h2>
           <Button onClick={handleStartGame} disabled={!imageLoaded} className="btn-romantic">
              <Play className="w-5 h-5 mr-2" /> Bắt đầu Game mới
           </Button>
        </div>
      )}

      {gameState === "playing" && (
        <>
           <div className="text-center mb-4 sticky top-2 z-10">
            <div className="inline-flex items-center gap-3 bg-card/90 backdrop-blur px-6 py-2 rounded-full shadow-soft border border-primary/20">
              <Clock className="w-5 h-5 text-primary" />
              <span className="timer-display text-xl font-bold">{formatTime(timeLeft)}</span>
            </div>
          </div>

          <div className="grid xl:grid-cols-2 gap-4 max-w-[1400px] mx-auto">
             <div className={myRole !== 1 ? "opacity-60 pointer-events-none grayscale-[0.3]" : ""}>
                <PlayerBoard
                    playerNumber={1}
                    pieces={player1Pieces} 
                    board={player1Board}
                    onDragStart={(piece) => handleDragStart(piece, 1)}
                    onDragEnd={handleDragEnd}
                    onDrop={handleDrop}
                    onRemove={handleRemove}
                    draggedPiece={draggedPiece}
                    imageRef={imageRef}
                    isFinished={p1Finished}
                />
             </div>
             <div className={myRole !== 2 ? "opacity-60 pointer-events-none grayscale-[0.3]" : ""}>
                <PlayerBoard
                    playerNumber={2}
                    pieces={player2Pieces}
                    board={player2Board}
                    onDragStart={(piece) => handleDragStart(piece, 2)}
                    onDragEnd={handleDragEnd}
                    onDrop={handleDrop}
                    onRemove={handleRemove}
                    draggedPiece={draggedPiece}
                    imageRef={imageRef}
                    isFinished={p2Finished}
                />
             </div>
          </div>

          <div className="text-center mt-8 pb-8">
            <Button 
                onClick={handleSubmit} 
                disabled={(myRole === 1 && p1Finished) || (myRole === 2 && p2Finished)}
                className={`w-full md:w-auto px-12 py-6 text-lg ${((myRole === 1 && p1Finished) || (myRole === 2 && p2Finished)) ? "bg-muted text-muted-foreground" : "btn-romantic"}`}
            >
                <Trophy className="w-6 h-6 mr-2" /> 
                {((myRole === 1 && p1Finished) || (myRole === 2 && p2Finished)) ? "Đã nộp! Chờ người kia..." : "Nộp bài của tôi"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

// --- COMPONENT CON ---
const PlayerBoard = ({ playerNumber, pieces, board, onDragStart, onDragEnd, onDrop, onRemove, draggedPiece, imageRef, isFinished }: any) => {
    // Đảm bảo board luôn chuẩn format
    const safeBoard = board || Array(PIECES_PER_PLAYER).fill(null);
    const placedIds = new Set(safeBoard.filter((id: any) => id !== null));
    const availablePieces = pieces.filter((p: any) => !placedIds.has(p.id));

    const pieceSize = 50; 
    const slotSize = 65; 

    return (
        <div className={`player-card border-2 ${isFinished ? "border-green-500 bg-green-50/50" : "border-primary/10"}`}>
            <div className="flex items-center gap-2 mb-4 bg-primary/5 p-2 rounded-lg">
                <Users className="w-5 h-5 text-primary" />
                <h3 className="font-serif text-xl font-bold">
                {playerNumber === 1 ? "👰 Cô dâu" : "🤵 Chú rể"}
                </h3>
                {isFinished && <span className="ml-auto text-green-600 font-bold text-sm">ĐÃ XONG ✅</span>}
            </div>

            <div className="flex flex-col md:flex-row gap-6 items-start">
                <div className="flex-shrink-0 mx-auto md:mx-0">
                    <p className="text-sm text-muted-foreground mb-2 font-medium">Khung ghép hình:</p>
                    <div 
                        className="grid gap-1 bg-muted/50 p-2 rounded-lg border-2 border-dashed border-primary/20"
                        style={{ gridTemplateColumns: `repeat(${GRID_COLS / 2}, ${slotSize}px)` }}
                    >
                        {safeBoard.map((pieceId: number | null, index: number) => {
                            const piece = pieceId !== null ? pieces.find((p: any) => p.id === pieceId) : null;
                            const isActive = draggedPiece?.player === playerNumber && pieceId === null;

                            return (
                                <div
                                    key={index}
                                    // SỬA: Màu xanh lá cây thay vì đỏ để tạo cảm giác được phép thả vào
                                    className={`puzzle-slot relative bg-white border border-gray-200 ${isActive ? "ring-2 ring-green-500 bg-green-50 scale-105 z-10" : "hover:bg-gray-50"}`}
                                    style={{ width: slotSize, height: slotSize, transition: "all 0.2s" }}
                                    onDragOver={(e) => {
                                        e.preventDefault(); 
                                        e.dataTransfer.dropEffect = "move";
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        !isFinished && onDrop(index);
                                    }}
                                    onClick={() => !isFinished && piece && onRemove(index)}
                                >
                                    {!piece && <span className="absolute inset-0 flex items-center justify-center text-gray-200 text-xs pointer-events-none select-none">{index + 1}</span>}

                                    {piece && imageRef.current && (
                                        <div
                                            className="w-full h-full rounded-[4px] shadow-sm pointer-events-none"
                                            style={{
                                                backgroundImage: `url(${weddingImage})`,
                                                backgroundSize: `${imageRef.current.width * (slotSize / (imageRef.current.width / GRID_COLS))}px ${imageRef.current.height * (slotSize / (imageRef.current.height / GRID_ROWS))}px`,
                                                backgroundPosition: `-${piece.imageX * (slotSize / (imageRef.current.width / GRID_COLS))}px -${piece.imageY * (slotSize / (imageRef.current.height / GRID_ROWS))}px`,
                                            }}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex-grow w-full">
                    <p className="text-sm text-muted-foreground mb-2 font-medium">Kho mảnh ghép ({availablePieces.length}):</p>
                    <div className="flex flex-wrap gap-2 justify-center content-start min-h-[200px] max-h-[450px] overflow-y-auto bg-muted/30 p-3 rounded-lg border-inner">
                        {!isFinished && availablePieces.map((piece: any) => (
                             <div
                                key={piece.id}
                                className="puzzle-piece shadow-md cursor-grab active:cursor-grabbing rounded-[4px] hover:scale-105 transition-transform"
                                style={{
                                    width: pieceSize, height: pieceSize,
                                    backgroundImage: imageRef.current ? `url(${weddingImage})` : undefined,
                                    backgroundSize: imageRef.current ? `${imageRef.current.width * (pieceSize / (imageRef.current.width / GRID_COLS))}px ${imageRef.current.height * (pieceSize / (imageRef.current.height / GRID_ROWS))}px` : undefined,
                                    backgroundPosition: imageRef.current ? `-${piece.imageX * (pieceSize / (imageRef.current.width / GRID_COLS))}px -${piece.imageY * (pieceSize / (imageRef.current.height / GRID_ROWS))}px` : undefined,
                                }}
                                draggable
                                onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = "move";
                                    onDragStart(piece);
                                }}
                                onDragEnd={onDragEnd} // SỬA: Thêm dòng này để fix lỗi bị kẹt màu
                             />
                        ))}
                        {isFinished && <p className="text-center w-full mt-10 text-green-600 font-medium">Bạn đã nộp bài!</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PuzzleGame;